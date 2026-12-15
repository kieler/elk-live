/*
 * Copyright (c) 2026 Obeo and others.
 *
 * This program and the accompanying materials are made available under the
 * terms of the Eclipse Public License 2.0 which is available at
 * http://www.eclipse.org/legal/epl-2.0.
 *
 * SPDX-License-Identifier: EPL-2.0
 */
package de.cau.cs.kieler.elkgraph.web;

import static org.junit.Assert.assertTrue;

import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

import org.eclipse.jetty.util.thread.QueuedThreadPool;
import org.junit.Test;

public class JettyIdleThreadPoolTest {

    @Test(timeout = 10000)
    public void processesNewWorkAfterIdleWorkersHaveBeenRemoved() throws Exception {
        QueuedThreadPool pool = new QueuedThreadPool(10, 3, 200);
        pool.setReservedThreads(0);
        pool.setDaemon(true);
        pool.setStopTimeout(2000);
        CountDownLatch started = new CountDownLatch(3);
        CountDownLatch release = new CountDownLatch(1);
        try {
            pool.start();
            for (int index = 0; index < 3; index++) {
                pool.execute(() -> {
                    started.countDown();
                    try {
                        release.await();
                    } catch (InterruptedException exception) {
                        Thread.currentThread().interrupt();
                    }
                });
            }
            assertTrue("Long-lived tasks did not start", started.await(2, TimeUnit.SECONDS));

            // Model selectors and acceptors that remain busy while spare workers expire.
            long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(3);
            while (pool.getThreads() > 3 && System.nanoTime() < deadline) {
                Thread.sleep(10);
            }
            assertTrue("The pool did not release its idle workers", pool.getThreads() == 3);

            CountDownLatch response = new CountDownLatch(1);
            pool.execute(response::countDown);
            assertTrue("New work stalled after the idle period", response.await(2, TimeUnit.SECONDS));
        } finally {
            release.countDown();
            pool.stop();
        }
    }
}
